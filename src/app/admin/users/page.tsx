"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, ago, Spinner, Btn, Card, Input, Select, Badge,
  SectionTitle, StatusBadge, StatusDot, EmptyState, Th, Td, AnimatePresence, motion,
} from "../_components/shared";
import type { SaaSUser } from "../_components/shared";

export default function UsersPage() {
  const token = useAdminToken();
  const [users, setUsers] = useState<SaaSUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<SaaSUser | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [editEmail, setEditEmail] = useState("");
  const [editName, setEditName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(() => { setLoading(true); api("/api/admin/all-users", token).then(d => setUsers(d.users || [])).finally(() => setLoading(false)); }, [token]);
  useEffect(load, [load]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const openUser = (u: SaaSUser) => { setSelected(u); setEditEmail(u.email || ""); setEditName(u.name || ""); setNewPassword(""); setNewPin(""); setConfirmDelete(false); };
  const closeUser = () => { setSelected(null); setConfirmDelete(false); };

  const doAction = async (body: any) => {
    if (!selected) return;
    setBusy(selected.id);
    try {
      const res = await api("/api/admin/all-users", token, { method: "PATCH", body: JSON.stringify({ userId: selected.id, ...body }) });
      if (res.error) { showToast("Error: " + res.error); return; }
      showToast(res.message || "Updated!");
      load();
      setTimeout(() => {
        api("/api/admin/all-users", token).then(d => {
          const updated = (d.users || []).find((u: SaaSUser) => u.id === selected.id);
          if (updated) { setSelected(updated); setEditEmail(updated.email); setEditName(updated.name || ""); }
        });
      }, 300);
    } catch (e: any) { showToast("Error: " + e.message); }
    finally { setBusy(null); }
  };

  const saveProfile = () => doAction({ email: editEmail.trim(), name: editName.trim() });
  const resetPassword = () => { if (!newPassword || newPassword.length < 4) return; doAction({ action: "reset-password", newPassword }); setNewPassword(""); };
  const resetPin = () => { if (!newPin || newPin.length < 4) return; doAction({ action: "reset-pin", newPin }); setNewPin(""); };
  const sendResetEmail = () => doAction({ action: "send-reset-email" });
  const toggleVerified = () => doAction({ action: "toggle-verified" });
  const changePlan = (plan: string) => doAction({ subscriptionPlan: plan, subscriptionStatus: plan === "free" ? "inactive" : "active" });

  const deleteUser = async () => {
    if (!selected) return;
    setBusy(selected.id);
    await api(`/api/admin/all-users?userId=${selected.id}`, token, { method: "DELETE" });
    showToast("User deleted"); closeUser(); load(); setBusy(null);
  };

  if (loading) return <Spinner />;

  const filtered = users.filter(u => !search ||
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.agentName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {toast && (
          <motion.div initial={{opacity:0,y:-20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-20}} className="fixed top-6 right-6 z-[100] bg-[#141414] border border-white/10 rounded-xl px-5 py-3 text-sm text-white font-medium shadow-2xl">{toast}</motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "TOTAL USERS", val: users.length },
          { label: "VERIFIED", val: users.filter(u => u.emailVerified === 1).length },
          { label: "PAYING", val: users.filter(u => u.subscriptionStatus === "active").length },
          { label: "ADMINS", val: users.filter(u => u.isAdmin === 1).length },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-5">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-semibold text-white">{m.val}</div>
          </div>
        ))}
      </div>

      <Card>
        <div className="px-6 py-4 border-b border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <SectionTitle>All Users ({filtered.length})</SectionTitle>
          <div className="flex items-center gap-2">
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users..." className="w-52 !py-1.5" />
            <Btn onClick={load}>Refresh</Btn>
          </div>
        </div>
        {filtered.length === 0 ? <EmptyState text="No users found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-white/5"><Th>User</Th><Th>Agent</Th><Th>Plan</Th><Th>Status</Th><Th>Provider</Th><Th>Joined</Th><Th>Actions</Th></tr></thead>
              <tbody className="divide-y divide-white/[0.03]">
                {filtered.map(u => (
                  <tr key={u.id} className="hover:bg-white/[0.015] transition-colors cursor-pointer" onClick={() => openUser(u)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[11px] font-mono font-semibold text-[#A1A1A1]">{(u.name || u.email)[0].toUpperCase()}</div>
                        <div>
                          <div className="text-sm font-semibold text-white flex items-center gap-2">
                            {u.name || "—"}
                            {u.isAdmin === 1 && <Badge variant="orange">ADMIN</Badge>}
                            {u.emailVerified === 1 && <span className="text-emerald-400 text-[10px]">✓</span>}
                          </div>
                          <div className="text-[#A1A1A1]/50 text-xs font-mono">{u.email}</div>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      {u.agentName ? (
                        <div>
                          <div className="flex items-center gap-1.5"><StatusDot status={u.agentStatus || "inactive"} /><span className="text-sm font-mono text-white">{u.agentName}</span></div>
                          <div className="text-[10px] font-mono text-[#A1A1A1]/30 mt-0.5">{u.agentModel?.replace("bailian/", "")} · :{u.agentPort}</div>
                        </div>
                      ) : <span className="text-[#A1A1A1]/20 text-xs font-mono">No agent</span>}
                    </Td>
                    <Td><Badge variant={u.subscriptionPlan === "free" || !u.subscriptionPlan ? "default" : "green"}>{u.subscriptionPlan || "free"}</Badge></Td>
                    <Td><StatusBadge status={u.agentStatus || u.subscriptionStatus || "inactive"} /></Td>
                    <Td><Badge>{u.provider || "credentials"}</Badge></Td>
                    <Td className="text-[#A1A1A1]/40 text-xs font-mono">{ago(u.createdAt)}</Td>
                    <Td><Btn variant="ghost" onClick={(e: any) => { e?.stopPropagation(); openUser(u); }}>Edit</Btn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* User detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={closeUser}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
            <motion.div initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.95}}
              className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-none sm:rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl"
              onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="sticky top-0 z-10 bg-[#0a0a0a] border-b border-white/5 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-sm font-mono font-semibold text-[#A1A1A1]">{(selected.name || selected.email)[0].toUpperCase()}</div>
                  <div>
                    <div className="text-white font-bold flex items-center gap-2">{selected.name || "—"}{selected.isAdmin === 1 && <Badge variant="orange">ADMIN</Badge>}</div>
                    <div className="text-[#A1A1A1]/50 text-xs font-mono">{selected.email}</div>
                  </div>
                </div>
                <button onClick={closeUser} className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">✕</button>
              </div>

              <div className="p-6 space-y-6">
                {/* Profile */}
                <div>
                  <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-[#ff5a2d]" /> Profile</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Name</label><Input value={editName} onChange={e => setEditName(e.target.value)} placeholder="User name" /></div>
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Email</label><Input value={editEmail} onChange={e => setEditEmail(e.target.value)} placeholder="user@example.com" /></div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Btn onClick={saveProfile} disabled={busy === selected.id || !editEmail.trim()}>{busy === selected.id ? "Saving..." : "Save Profile"}</Btn>
                    <Btn variant="secondary" onClick={toggleVerified}>{selected.emailVerified === 1 ? "Unverify Email" : "Verify Email"}</Btn>
                  </div>
                </div>

                {/* Subscription */}
                <div className="border-t border-white/5 pt-5">
                  <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Subscription</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Plan</label>
                      <Select value={selected.subscriptionPlan || "free"} onChange={e => changePlan(e.target.value)} options={[{ value: "free", label: "Free" }, { value: "starter", label: "Starter" }, { value: "pro", label: "Pro" }, { value: "enterprise", label: "Enterprise" }]} />
                    </div>
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Credits</label><div className="text-white font-mono text-sm py-2">{selected.credits ?? 0}</div></div>
                  </div>
                </div>

                {/* Agent Info */}
                {selected.agentName && (
                  <div className="border-t border-white/5 pt-5">
                    <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-400" /> Agent</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[{ label: "Name", val: selected.agentName }, { label: "Model", val: selected.agentModel?.replace("bailian/", "") || "—" }, { label: "Port", val: ":" + selected.agentPort }, { label: "Status", val: selected.agentStatus || "unknown" }].map((item, i) => (
                        <div key={i}><div className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1">{item.label}</div><div className="text-white text-sm font-mono">{item.val}</div></div>
                      ))}
                    </div>
                    {selected.lastLogin && <div className="mt-2 text-[#A1A1A1]/40 text-xs font-mono">Last login: {ago(selected.lastLogin)}</div>}
                  </div>
                )}

                {/* Security */}
                <div className="border-t border-white/5 pt-5">
                  <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Security</h3>
                  <div className="space-y-3">
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Set New Password</label>
                      <div className="flex gap-2"><Input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password (min 4 chars)" className="flex-1" /><Btn onClick={resetPassword} disabled={busy === selected.id || newPassword.length < 4}>Set Password</Btn></div>
                    </div>
                    {selected.agentName && (
                      <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Set New Agent PIN</label>
                        <div className="flex gap-2"><Input type="text" value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="New PIN (min 4 digits)" className="flex-1" inputMode="numeric" /><Btn onClick={resetPin} disabled={busy === selected.id || newPin.length < 4}>Set PIN</Btn></div>
                      </div>
                    )}
                    <div><label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Email Actions</label><Btn variant="secondary" onClick={sendResetEmail} disabled={busy === selected.id}>Send Password Reset Email to User</Btn></div>
                  </div>
                </div>

                {/* Role */}
                <div className="border-t border-white/5 pt-5">
                  <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" /> Role</h3>
                  <Btn variant={selected.isAdmin === 1 ? "danger" : "secondary"} onClick={() => doAction({ isAdmin: selected.isAdmin !== 1 })} disabled={busy === selected.id}>
                    {selected.isAdmin === 1 ? "Revoke Admin" : "Make Admin"}
                  </Btn>
                </div>

                {/* Danger Zone */}
                <div className="border-t border-red-500/10 pt-5">
                  <h3 className="text-red-400 font-bold text-sm mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-red-400" /> Danger Zone</h3>
                  {!confirmDelete ? (
                    <Btn variant="danger" onClick={() => setConfirmDelete(true)}>Delete User</Btn>
                  ) : (
                    <div className="flex items-center gap-3 bg-red-500/5 border border-red-500/20 rounded-xl p-4">
                      <span className="text-red-400 text-sm font-medium">Delete {selected.name || selected.email}? This cannot be undone.</span>
                      <Btn variant="danger" onClick={deleteUser} disabled={busy === selected.id}>Yes, Delete</Btn>
                      <Btn variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
