"use client";
import { useState } from "react";
import {
  api, useAdminToken, Btn, Card, Input, Textarea, Label, SectionTitle,
} from "../_components/shared";

export default function EmailPage() {
  const token = useAdminToken();
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const send = async () => {
    setSending(true); setResult(null);
    try {
      const res = await api("/api/admin/email-send", token, { method: "POST", body: JSON.stringify({ to, subject, html }) });
      setResult(res.success ? { ok: true, msg: `Sent — ID: ${res.id}` } : { ok: false, msg: res.error || "Failed" });
    } catch (e: any) { setResult({ ok: false, msg: e.message }); }
    setSending(false);
  };

  const templates = [
    { label: "Welcome", subj: "Welcome to TanpaCoding!", body: `<div style="font-family:system-ui;max-width:480px;margin:0 auto;padding:24px"><h2 style="color:#fff">Welcome to TanpaCoding 🎉</h2><p style="color:#a1a1a1">Your AI agent is ready. Start chatting now.</p><a href="https://tanpacoding.com" style="display:inline-block;padding:10px 20px;background:#ff5a2d;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;margin-top:12px">Open Dashboard →</a></div>` },
    { label: "Maintenance", subj: "Scheduled Maintenance — TanpaCoding", body: `<div style="font-family:system-ui;max-width:480px;margin:0 auto;padding:24px"><h2 style="color:#fff">Scheduled Maintenance</h2><p style="color:#a1a1a1">We'll be performing maintenance on <strong>[DATE]</strong> at <strong>[TIME]</strong>. Service may be briefly interrupted.</p><p style="color:#666;font-size:14px">Thank you for your patience.</p></div>` },
    { label: "Feature Update", subj: "New on TanpaCoding — Check it out!", body: `<div style="font-family:system-ui;max-width:480px;margin:0 auto;padding:24px"><h2 style="color:#fff">What's New 🚀</h2><ul style="color:#a1a1a1"><li>Feature 1</li><li>Feature 2</li><li>Feature 3</li></ul><a href="https://tanpacoding.com" style="display:inline-block;padding:10px 20px;background:#ff5a2d;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;margin-top:12px">Try it now →</a></div>` },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <SectionTitle>Compose Email</SectionTitle>
        <p className="text-[#A1A1A1]/50 text-xs font-mono mt-1 mb-5">Send via Resend — requires RESEND_API_KEY in .env</p>
        <div className="space-y-4">
          <div><Label>Recipient</Label><Input value={to} onChange={e => setTo(e.target.value)} placeholder="user@example.com" /></div>
          <div><Label>Subject</Label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject..." /></div>
          <div><Label>HTML Body</Label><Textarea value={html} onChange={e => setHtml(e.target.value)} placeholder="<h1>Hello!</h1>" rows={8} /></div>
          <div className="flex items-center gap-4">
            <Btn onClick={send} variant="primary" disabled={sending || !to || !subject || !html}>{sending ? "SENDING..." : "SEND EMAIL →"}</Btn>
            {result && <span className={`text-sm font-mono ${result.ok ? "text-emerald-400" : "text-red-400"}`}>{result.msg}</span>}
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <SectionTitle>Quick Templates</SectionTitle>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/5 rounded-xl overflow-hidden border border-white/10 mt-4">
          {templates.map(t => (
            <button key={t.label} onClick={() => { setSubject(t.subj); setHtml(t.body); }}
              className="bg-[#000] p-5 text-left hover:bg-[#0a0a0a] transition-colors">
              <div className="text-sm font-semibold text-white">{t.label}</div>
              <div className="text-xs font-mono text-[#A1A1A1]/40 mt-1 truncate">{t.subj}</div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
