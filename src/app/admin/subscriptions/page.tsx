"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, Spinner, Btn, Card, Input, Select, Label, SectionTitle,
  Badge, EmptyState, AnimatePresence, motion,
} from "../_components/shared";
import type { SubPlan } from "../_components/shared";

export default function SubscriptionsPage() {
  const token = useAdminToken();
  const [plans, setPlans] = useState<SubPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<SubPlan | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: 0, maxAgents: 1, maxMessages: 100, stripePriceId: "", interval: "month" });

  const load = useCallback(() => { setLoading(true); api("/api/admin/subscriptions", token).then(d => setPlans(d.plans || [])).finally(() => setLoading(false)); }, [token]);
  useEffect(load, [load]);

  const save = async () => {
    const body = editing?.id ? { id: editing.id, ...form, price: form.price * 100 } : { ...form, price: form.price * 100 };
    await api("/api/admin/subscriptions", token, { method: "POST", body: JSON.stringify(body) });
    setEditing(null); setForm({ name: "", description: "", price: 0, maxAgents: 1, maxMessages: 100, stripePriceId: "", interval: "month" }); load();
  };
  const del = async (id: string) => { if (!confirm("Delete this plan?")) return; await fetch(`/api/admin/subscriptions?id=${id}`, { method: "DELETE", headers: { "x-admin-token": token } }); load(); };
  const edit = (p: SubPlan) => { setEditing(p); setForm({ name: p.name, description: p.description || "", price: p.price / 100, maxAgents: p.maxAgents ?? 1, maxMessages: p.maxMessages ?? 100, stripePriceId: p.stripePriceId || "", interval: p.interval }); };
  const startNew = () => { setEditing({ id: "", name: "", description: null, stripePriceId: null, price: 0, currency: "usd", interval: "month", features: null, maxAgents: 1, maxMessages: 100, isActive: 1, sortOrder: 0 }); setForm({ name: "", description: "", price: 0, maxAgents: 1, maxMessages: 100, stripePriceId: "", interval: "month" }); };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      {/* Coming Soon banner */}
      <div className="rounded-2xl border border-[#ff5a2d]/20 bg-[#ff5a2d]/5 p-5 flex items-center gap-4">
        <div className="h-10 w-10 rounded-xl bg-[#ff5a2d]/15 flex items-center justify-center shrink-0">
          <span className="text-lg">🚀</span>
        </div>
        <div className="flex-1">
          <h3 className="text-white font-semibold text-sm">Subscription Plans — Coming Soon</h3>
          <p className="text-[#A1A1A1]/60 text-xs font-mono mt-0.5">Payment integration in progress. Plans below are drafts. Stripe webhooks will be enabled in Phase 2.</p>
        </div>
        <Badge variant="orange">SOON</Badge>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {plans.map(p => (
          <div key={p.id} className="bg-[#000] p-6 hover:bg-[#0a0a0a] transition-colors relative">
            {p.isActive === 0 && <Badge variant="red">Disabled</Badge>}
            <h4 className="font-semibold text-white text-lg">{p.name}</h4>
            <div className="mt-2">
              <span className="text-3xl font-semibold text-white tracking-tight">${(p.price / 100).toFixed(0)}</span>
              <span className="text-[#A1A1A1]/50 text-sm font-mono ml-1">/{p.interval}</span>
            </div>
            {p.description && <p className="text-[#A1A1A1]/60 text-sm font-mono mt-2 leading-relaxed">{p.description}</p>}
            <div className="mt-4 space-y-1 text-xs font-mono text-[#A1A1A1]/40">
              <div className="flex justify-between"><span>Max agents</span><span className="text-white/70">{p.maxAgents === -1 ? "Unlimited" : p.maxAgents}</span></div>
              <div className="flex justify-between"><span>Max messages</span><span className="text-white/70">{p.maxMessages === -1 ? "Unlimited" : p.maxMessages?.toLocaleString()}</span></div>
              {p.stripePriceId && <div className="flex justify-between"><span>Stripe</span><span className="text-white/30">{p.stripePriceId.slice(0, 16)}...</span></div>}
            </div>
            <div className="flex gap-2 mt-5">
              <Btn onClick={() => edit(p)}>Edit</Btn>
              <Btn onClick={() => del(p.id)} variant="danger">Delete</Btn>
            </div>
          </div>
        ))}
        {!editing && (
          <div onClick={startNew} className="bg-[#000] p-6 flex items-center justify-center hover:bg-[#0a0a0a] transition-colors cursor-pointer min-h-[200px]">
            <div className="text-center">
              <div className="text-2xl text-white/10 mb-2 font-mono">+</div>
              <div className="text-[#A1A1A1]/40 text-sm font-mono">Add plan</div>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {editing !== null && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <Card className="p-6">
              <SectionTitle>{editing.id ? "Edit plan" : "New plan"}</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div><Label>Name</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Starter" /></div>
                <div><Label>Price (USD/mo)</Label><Input type="number" value={form.price} onChange={e => setForm({ ...form, price: parseFloat(e.target.value) || 0 })} /></div>
                <div><Label>Max agents (-1 = unlimited)</Label><Input type="number" value={form.maxAgents} onChange={e => setForm({ ...form, maxAgents: parseInt(e.target.value) || 0 })} /></div>
                <div><Label>Max messages (-1 = unlimited)</Label><Input type="number" value={form.maxMessages} onChange={e => setForm({ ...form, maxMessages: parseInt(e.target.value) || 0 })} /></div>
                <div><Label>Stripe Price ID</Label><Input value={form.stripePriceId} onChange={e => setForm({ ...form, stripePriceId: e.target.value })} placeholder="price_xxx..." /></div>
                <div><Label>Interval</Label><Select value={form.interval} onChange={e => setForm({ ...form, interval: e.target.value })} options={[{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }]} /></div>
                <div className="md:col-span-2"><Label>Description</Label><Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Best for small teams..." /></div>
              </div>
              <div className="flex gap-2 mt-5">
                <Btn onClick={save} variant="primary">Save plan</Btn>
                <Btn onClick={() => setEditing(null)}>Cancel</Btn>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
