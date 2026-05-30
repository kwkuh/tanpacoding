"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, ago, Spinner, Btn, Card, CardHeader, Input, Label,
  SectionTitle, Badge, EmptyState, Th, Td,
} from "../_components/shared";

interface AdminUser {
  id: string; email: string; name: string | null; image: string | null;
  provider: string | null; isAdmin: number | null; emailVerified: number | null;
  createdAt: number; updatedAt: number;
}

export default function ProfilePage() {
  const token = useAdminToken();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showPromote, setShowPromote] = useState(false);
  const [promoteForm, setPromoteForm] = useState({ email: "", name: "" });

  const load = useCallback(() => {
    api("/api/admin/profile", token).then(d => { setAdmins(d.admins || []); setTotalUsers(d.totalUsers || 0); setLoading(false); }).catch(() => setLoading(false));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const promoteUser = async () => {
    await api("/api/admin/profile", token, { method: "POST", body: JSON.stringify({ action: "create", email: promoteForm.email, name: promoteForm.name }) });
    setPromoteForm({ email: "", name: "" }); setShowPromote(false); load();
  };

  const removeAdmin = async (id: string) => {
    if (!confirm("Remove admin privileges for this user?")) return;
    await api("/api/admin/profile", token, { method: "POST", body: JSON.stringify({ action: "remove-admin", id }) });
    load();
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "ADMIN USERS", val: admins.length },
          { label: "TOTAL USERS", val: totalUsers },
          { label: "ADMIN RATIO", val: totalUsers > 0 ? `${((admins.length / totalUsers) * 100).toFixed(1)}%` : "—" },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-6">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-semibold text-white">{m.val}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <Btn variant="primary" onClick={() => setShowPromote(!showPromote)}>+ Add Admin</Btn>
      </div>

      {showPromote && (
        <Card className="p-6">
          <SectionTitle>Promote User to Admin</SectionTitle>
          <p className="text-xs font-mono text-[#A1A1A1]/40 mt-1 mb-4">If the email exists, the user will be promoted. Otherwise a new admin account is created.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><Label>Email *</Label><Input value={promoteForm.email} onChange={e => setPromoteForm(f => ({ ...f, email: e.target.value }))} placeholder="admin@example.com" /></div>
            <div><Label>Name *</Label><Input value={promoteForm.name} onChange={e => setPromoteForm(f => ({ ...f, name: e.target.value }))} placeholder="John Doe" /></div>
          </div>
          <div className="flex gap-3 mt-4">
            <Btn variant="primary" onClick={promoteUser} disabled={!promoteForm.email || !promoteForm.name}>Promote</Btn>
            <Btn onClick={() => setShowPromote(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader action={<span className="text-xs font-mono text-[#A1A1A1]/40">{admins.length} admin{admins.length !== 1 ? "s" : ""}</span>}>Admin Users</CardHeader>
        {admins.length === 0 ? <EmptyState text="No admin users found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/5"><tr><Th>User</Th><Th>Email</Th><Th>Provider</Th><Th>Verified</Th><Th>Joined</Th><Th></Th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {admins.map(a => (
                  <tr key={a.id} className="hover:bg-white/[0.02] transition-colors">
                    <Td>
                      <div className="flex items-center gap-3">
                        {a.image ? (
                          <img src={a.image} alt="" className="w-7 h-7 rounded-full" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#ff5a2d]/20 flex items-center justify-center text-[#ff5a2d] text-xs font-bold">
                            {(a.name || a.email)?.[0]?.toUpperCase()}
                          </div>
                        )}
                        <span className="text-white text-sm font-semibold">{a.name || "—"}</span>
                      </div>
                    </Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]">{a.email}</span></Td>
                    <Td><Badge>{a.provider || "credentials"}</Badge></Td>
                    <Td><Badge variant={a.emailVerified ? "green" : "yellow"}>{a.emailVerified ? "Yes" : "No"}</Badge></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40">{ago(a.createdAt)}</span></Td>
                    <Td>{admins.length > 1 && (<Btn variant="danger" onClick={() => removeAdmin(a.id)} className="text-[10px]">Remove</Btn>)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
