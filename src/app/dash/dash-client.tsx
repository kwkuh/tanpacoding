"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  History,
  LogOut,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Users,
  Zap,
  TrendingUp,
  Clock,
  Layers,
} from "lucide-react";
import {
  LangProvider,
  LangSwitch,
  useLang,
} from "@/lib/landing/lang-provider";

interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  plan: string;
  credits: number;
}

interface Blueprint {
  id: string;
  idea: string;
  productName: string;
  category: string;
  readinessScore: number;
  traeHandoffs: number;
  createdAt: number;
}

interface Stats {
  blueprintsGenerated: number;
  traeHandoffs: number;
  hoursSaved: number;
  revisionsAvoided: number;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  pending?: boolean;
}

type Tab = "workspace" | "library" | "team";

export default function DashClient({ user }: { user: User }) {
  return (
    <LangProvider>
      <DashInner user={user} />
    </LangProvider>
  );
}

function DashInner({ user }: { user: User }) {
  const { lang } = useLang();
  const [tab, setTab] = useState<Tab>("workspace");
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [stats, setStats] = useState<Stats>({
    blueprintsGenerated: 0,
    traeHandoffs: 0,
    hoursSaved: 0,
    revisionsAvoided: 0,
  });

  async function reload() {
    try {
      const r = await fetch("/api/blueprints", { cache: "no-store" });
      if (r.ok) {
        const data = await r.json();
        setBlueprints(data.items || []);
        setStats(data.stats || stats);
      }
    } catch {}
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-white flex flex-col">
      {/* Top bar */}
      <header className="border-b border-white/5 bg-[#0d0d0e]/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-4">
          <a href="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xl">🌮</span>
            <span className="font-bold tracking-tight hidden sm:inline">
              TanpaCoding
            </span>
          </a>

          <div className="hidden md:flex items-center gap-2 ml-2 text-xs font-mono">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white/60">TACO Agent</span>
            <span className="text-white/30">·</span>
            <span className="text-white/40">connected</span>
          </div>

          <div className="flex-1" />

          <LangSwitch />

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium leading-tight">
                {user.name}
              </div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 flex items-center gap-1 justify-end">
                {user.isAdmin && (
                  <span className="px-1.5 py-0.5 rounded bg-[#ff5a36]/15 text-[#ff5a36]">
                    admin
                  </span>
                )}
                <span>{user.plan}</span>
              </div>
            </div>
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#ff5a36] to-[#ff7350] flex items-center justify-center text-sm font-bold">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <button
              onClick={handleLogout}
              aria-label="Logout"
              className="text-white/40 hover:text-white p-1.5"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 -mb-px overflow-x-auto">
          <TabBtn active={tab === "workspace"} onClick={() => setTab("workspace")} icon={<Sparkles className="h-3.5 w-3.5" />}>
            {lang === "id" ? "Workspace" : "Workspace"}
          </TabBtn>
          <TabBtn active={tab === "library"} onClick={() => setTab("library")} icon={<History className="h-3.5 w-3.5" />}>
            {lang === "id" ? "Library" : "Library"}{" "}
            <span className="ml-1 text-[10px] text-white/40 font-mono">{blueprints.length}</span>
          </TabBtn>
          <TabBtn active={tab === "team"} onClick={() => setTab("team")} icon={<Users className="h-3.5 w-3.5" />}>
            {lang === "id" ? "Tim" : "Team"}
          </TabBtn>
        </div>
      </header>

      {/* Stats strip */}
      <div className="border-b border-white/5 bg-gradient-to-b from-[#ff5a36]/[0.04] to-transparent">
        <div className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
          <StatCard
            icon={<Layers className="h-4 w-4" />}
            label={lang === "id" ? "Blueprint dibuat" : "Blueprints generated"}
            value={stats.blueprintsGenerated}
          />
          <StatCard
            icon={<Send className="h-4 w-4" />}
            label={lang === "id" ? "Diserahkan ke Trae" : "Handed off to Trae"}
            value={stats.traeHandoffs}
          />
          <StatCard
            icon={<Clock className="h-4 w-4" />}
            label={lang === "id" ? "Jam dihemat (est.)" : "Hours saved (est.)"}
            value={stats.hoursSaved}
            unit="h"
            highlight
          />
          <StatCard
            icon={<TrendingUp className="h-4 w-4" />}
            label={lang === "id" ? "Revisi terhindari" : "Revisions avoided"}
            value={stats.revisionsAvoided}
          />
        </div>
      </div>

      {/* Main */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 md:py-8">
        {tab === "workspace" && (
          <Workspace
            user={user}
            blueprints={blueprints}
            onSaved={reload}
          />
        )}
        {tab === "library" && (
          <Library blueprints={blueprints} onChanged={reload} />
        )}
        {tab === "team" && <Team user={user} />}
      </main>
    </div>
  );
}

/* -------- workspace tab: live TACO chat + quick blueprint generator -------- */

function Workspace({
  user,
  blueprints,
  onSaved,
}: {
  user: User;
  blueprints: Blueprint[];
  onSaved: () => void;
}) {
  const { lang } = useLang();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        lang === "id"
          ? `Halo ${user.name.split(" ")[0]} 👋 Ceritakan ide aplikasi yang mau kamu bangun. Saya bantu strukturin jadi blueprint yang siap di-paste ke Trae.`
          : `Hi ${user.name.split(" ")[0]} 👋 Tell me the app idea you want to build. I'll structure it into a Trae-ready blueprint.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, streaming]);

  async function send() {
    const text = input.trim();
    if (!text || streaming) return;
    const newMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: text },
      { role: "assistant", content: "", pending: true },
    ];
    setMessages(newMessages);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: newMessages
            .slice(0, -1)
            .filter((m) => !m.pending)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const err = await res.text();
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = {
            role: "assistant",
            content: `⚠️ ${err.slice(0, 200)}`,
            pending: false,
          };
          return copy;
        });
        setStreaming(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let acc = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const ln of lines) {
          if (!ln.startsWith("data:")) continue;
          const p = ln.slice(5).trim();
          if (p === "[DONE]") continue;
          try {
            const obj = JSON.parse(p);
            if (obj.token) {
              acc += obj.token;
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = {
                  role: "assistant",
                  content: acc,
                  pending: true,
                };
                return copy;
              });
            }
          } catch {}
        }
      }

      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          content: acc,
          pending: false,
        };
        return copy;
      });
    } catch (e) {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          content: `⚠️ ${e instanceof Error ? e.message : "Network error"}`,
          pending: false,
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  async function quickGenerate(idea: string) {
    setInput(idea);
    // Persist a blueprint immediately for ROI tracking
    try {
      const r = await fetch("/api/blueprints", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea }),
      });
      if (r.ok) onSaved();
    } catch {}
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
      {/* Chat panel */}
      <div className="rounded-3xl border border-white/10 bg-[#0d0d0e]/80 backdrop-blur-xl flex flex-col h-[min(680px,calc(100vh-280px))]">
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-[#ff5a36]/15 flex items-center justify-center text-base">
              🌮
            </div>
            <div>
              <div className="text-sm font-semibold">TACO Agent</div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-white/40">
                {lang === "id" ? "perencana produk · live" : "product planner · live"}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 inline-flex items-center gap-1">
            <Zap className="h-3 w-3" /> {lang === "id" ? "siap untuk Trae" : "Trae-ready"}
          </span>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.map((m, i) => (
            <ChatBubble key={i} message={m} />
          ))}
        </div>

        <div className="px-5 py-4 border-t border-white/5">
          <div className="relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
              }}
              placeholder={
                lang === "id"
                  ? "Tulis ide aplikasi… ⌘+↵ untuk kirim"
                  : "Type your app idea… ⌘+↵ to send"
              }
              rows={2}
              className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 pr-14 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#ff5a36]/50"
              disabled={streaming}
            />
            <button
              onClick={send}
              disabled={!input.trim() || streaming}
              className="absolute right-2 bottom-2 h-9 w-9 rounded-xl bg-[#ff5a36] hover:bg-[#ff7350] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Right rail: quick blueprints + recent */}
      <div className="space-y-4">
        <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
            {lang === "id" ? "buat blueprint cepat" : "quick blueprint"}
          </div>
          <div className="space-y-2">
            {QUICK_TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => quickGenerate(t.label[lang])}
                className="w-full text-left flex items-start gap-3 p-3 rounded-2xl border border-white/5 hover:border-[#ff5a36]/40 bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
              >
                <span className="text-lg leading-none flex-shrink-0 mt-0.5">
                  {t.emoji}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">
                    {t.title[lang]}
                  </div>
                  <div className="text-xs text-white/50 line-clamp-2 mt-0.5">
                    {t.label[lang]}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
            {lang === "id" ? "blueprint terbaru" : "recent blueprints"}
          </div>
          {blueprints.length === 0 ? (
            <p className="text-xs text-white/40 italic">
              {lang === "id" ? "Belum ada. Coba prompt di atas." : "None yet. Try a prompt above."}
            </p>
          ) : (
            <div className="space-y-2">
              {blueprints.slice(0, 5).map((b) => (
                <a
                  key={b.id}
                  href={`#bp-${b.id}`}
                  className="block p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:border-white/20 transition-colors"
                >
                  <div className="text-sm font-medium text-white truncate">
                    {b.productName}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[10px] font-mono uppercase tracking-widest text-white/40">
                    <span className="text-[#ff5a36]">{b.readinessScore}/100</span>
                    <span>·</span>
                    <span>{b.category}</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
          isUser
            ? "bg-[#ff5a36] text-white"
            : "bg-white/[0.05] text-white/85 border border-white/10"
        }`}
      >
        {message.content}
        {message.pending && (
          <span className="inline-block w-1.5 h-3.5 ml-1 bg-white/60 animate-pulse align-middle" />
        )}
      </div>
    </div>
  );
}

/* -------- library tab -------- */

function Library({
  blueprints,
  onChanged,
}: {
  blueprints: Blueprint[];
  onChanged: () => void;
}) {
  const { lang } = useLang();
  const [active, setActive] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  async function openBlueprint(id: string) {
    setActive(id);
    setDetail(null);
    setCopied(false);
    const r = await fetch(`/api/blueprints/${id}`);
    if (r.ok) {
      const data = await r.json();
      setDetail(data);
    }
  }

  async function copyToTrae() {
    if (!detail) return;
    await navigator.clipboard.writeText(detail.traePrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    // log handoff
    await fetch(`/api/blueprints/${detail.id}`, { method: "POST" });
    onChanged();
  }

  async function deleteBp(id: string) {
    if (!confirm(lang === "id" ? "Hapus blueprint ini?" : "Delete this blueprint?")) return;
    await fetch(`/api/blueprints/${id}`, { method: "DELETE" });
    if (active === id) setActive(null);
    onChanged();
  }

  if (blueprints.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-12 text-center">
        <FileText className="h-10 w-10 text-white/30 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">
          {lang === "id" ? "Library masih kosong" : "Your library is empty"}
        </h3>
        <p className="text-sm text-white/50 max-w-md mx-auto">
          {lang === "id"
            ? "Buat blueprint pertama dari tab Workspace untuk membangun library."
            : "Generate your first blueprint from the Workspace tab to build your library."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
      <div className="space-y-2">
        {blueprints.map((b) => (
          <button
            key={b.id}
            onClick={() => openBlueprint(b.id)}
            className={`w-full text-left p-4 rounded-2xl border transition-colors ${
              active === b.id
                ? "border-[#ff5a36]/40 bg-[#ff5a36]/[0.06]"
                : "border-white/5 bg-white/[0.02] hover:border-white/15"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {b.productName}
                </div>
                <div className="text-xs text-white/50 truncate mt-0.5">
                  {b.idea}
                </div>
              </div>
              <span className="text-xs font-mono text-[#ff5a36] flex-shrink-0">
                {b.readinessScore}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-2 text-[10px] font-mono uppercase tracking-widest text-white/40">
              <span>{b.category}</span>
              {b.traeHandoffs > 0 && (
                <>
                  <span>·</span>
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    <Send className="h-3 w-3" />
                    {b.traeHandoffs}× → Trae
                  </span>
                </>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#0d0d0e]/80 backdrop-blur-xl overflow-hidden min-h-[400px]">
        {!detail ? (
          <div className="p-12 text-center text-sm text-white/40">
            {lang === "id" ? "Pilih blueprint untuk melihat detail." : "Select a blueprint to view detail."}
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="px-6 py-5 border-b border-white/5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-widest text-white/40 mb-1">
                  TACO Blueprint
                </div>
                <h2 className="text-xl font-bold truncate">
                  {detail.productName}
                </h2>
                <p className="text-xs text-white/50 mt-1 italic">
                  "{detail.idea}"
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className="text-right">
                  <div className="text-2xl font-bold text-[#ff5a36] leading-none tabular-nums">
                    {detail.readinessScore}
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-white/40">
                    {lang === "id" ? "siap" : "ready"}
                  </div>
                </div>
                <button
                  onClick={() => deleteBp(detail.id)}
                  className="ml-2 p-2 rounded-xl border border-white/10 text-white/40 hover:text-red-400 hover:border-red-400/30"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {detail.body?.sections?.map((s: any) => (
                <div key={s.key} className="border-l-2 border-[#ff5a36]/30 pl-4">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-white/70 mb-2">
                    {s.title}
                  </h3>
                  <pre className="text-sm text-white/70 leading-relaxed whitespace-pre-wrap font-sans">
                    {s.body}
                  </pre>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-white/5 bg-gradient-to-br from-[#ff5a36]/10 to-transparent flex items-center gap-3">
              <button
                onClick={copyToTrae}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ff5a36] px-5 py-3 text-sm font-semibold text-white hover:bg-[#ff7350] transition-all"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    {lang === "id" ? "Tersalin — paste ke Trae →" : "Copied — paste in Trae →"}
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    {lang === "id" ? "Salin & buka Trae" : "Copy & open Trae"}
                  </>
                )}
              </button>
              <a
                href="https://trae.ai"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-white/70 hover:text-white"
              >
                Trae <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------- team tab -------- */

function Team({ user }: { user: User }) {
  const { lang } = useLang();
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-[#0d0d0e]/80 p-6">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl font-bold">
              {lang === "id" ? "Tim TanpaCoding" : "TanpaCoding Team"}
            </h2>
            <p className="text-sm text-white/50 mt-1">
              {lang === "id"
                ? "Kolaborasi cross-role: PM, Designer, Engineer berbagi blueprint dan hand-off ke Trae secara terpadu."
                : "Cross-role collaboration: PM, Designer, Engineer share blueprints and hand off to Trae together."}
            </p>
          </div>
          <button
            disabled
            className="inline-flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/10 px-4 py-2 text-xs text-white/50"
            title="Coming soon"
          >
            <Plus className="h-3.5 w-3.5" />
            {lang === "id" ? "Undang anggota" : "Invite member"}
          </button>
        </div>

        <div className="space-y-2">
          <TeamRow
            name={user.name}
            email={user.email}
            role={lang === "id" ? "Pemilik · Admin" : "Owner · Admin"}
            you
          />
          <TeamRow
            name={lang === "id" ? "(Slot Tim)" : "(Team Slot)"}
            email={lang === "id" ? "undang lewat email" : "invite via email"}
            role={lang === "id" ? "Product Manager" : "Product Manager"}
            ghost
          />
          <TeamRow
            name={lang === "id" ? "(Slot Tim)" : "(Team Slot)"}
            email={lang === "id" ? "undang lewat email" : "invite via email"}
            role={lang === "id" ? "Designer" : "Designer"}
            ghost
          />
          <TeamRow
            name={lang === "id" ? "(Slot Tim)" : "(Team Slot)"}
            email={lang === "id" ? "undang lewat email" : "invite via email"}
            role={lang === "id" ? "Engineer" : "Engineer"}
            ghost
          />
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6">
        <h3 className="text-sm font-semibold mb-3 text-[#ff5a36]">
          {lang === "id" ? "Integrasi Trae untuk Tim" : "Trae Integration for Teams"}
        </h3>
        <ul className="space-y-2 text-sm text-white/70">
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            <span>
              {lang === "id"
                ? "Blueprint dibagikan langsung sebagai build prompt yang dapat di-paste oleh setiap engineer ke Trae."
                : "Blueprints share directly as build prompts each engineer can paste into Trae."}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            <span>
              {lang === "id"
                ? "Audit trail handoff Trae per blueprint — siapa, kapan, berapa kali."
                : "Audit trail of Trae handoffs per blueprint — who, when, how many times."}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            <span>
              {lang === "id"
                ? "ROI dashboard membantu manajer melihat dampak nyata pada cycle time tim."
                : "ROI dashboard helps managers see real impact on team cycle time."}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}

function TeamRow({
  name,
  email,
  role,
  you,
  ghost,
}: {
  name: string;
  email: string;
  role: string;
  you?: boolean;
  ghost?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 p-3 rounded-2xl border ${
        ghost ? "border-dashed border-white/10 bg-transparent" : "border-white/5 bg-white/[0.02]"
      }`}
    >
      <div
        className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
          ghost ? "bg-white/[0.04] text-white/30" : "bg-gradient-to-br from-[#ff5a36] to-[#ff7350]"
        }`}
      >
        {ghost ? "+" : name.slice(0, 1).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-medium truncate ${ghost ? "text-white/40" : "text-white"}`}>
          {name}
          {you && (
            <span className="ml-2 text-[10px] font-mono uppercase tracking-widest text-[#ff5a36]">
              you
            </span>
          )}
        </div>
        <div className="text-xs text-white/40 truncate">{email}</div>
      </div>
      <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 flex-shrink-0">
        {role}
      </div>
    </div>
  );
}

/* -------- bits -------- */

function TabBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
        active
          ? "border-[#ff5a36] text-white"
          : "border-transparent text-white/50 hover:text-white"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function StatCard({
  icon,
  label,
  value,
  unit,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight
          ? "border-[#ff5a36]/30 bg-[#ff5a36]/[0.05]"
          : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-mono uppercase tracking-widest text-white/40">
          {label}
        </span>
        <span className={highlight ? "text-[#ff5a36]" : "text-white/40"}>
          {icon}
        </span>
      </div>
      <div className="flex items-baseline gap-1">
        <span
          className={`text-2xl font-bold tabular-nums ${
            highlight ? "text-[#ff5a36]" : "text-white"
          }`}
        >
          {value}
        </span>
        {unit && <span className="text-sm text-white/40">{unit}</span>}
      </div>
    </div>
  );
}

const QUICK_TEMPLATES = [
  {
    id: "crm",
    emoji: "📇",
    title: { id: "CRM Agensi", en: "Agency CRM" },
    label: {
      id: "CRM ringan untuk agensi kecil — kelola leads, deal stage, follow-up, forecast revenue.",
      en: "Lean CRM for small agencies — manage leads, deal stages, follow-ups, revenue forecast.",
    },
  },
  {
    id: "booking",
    emoji: "📅",
    title: { id: "Booking Klinik", en: "Clinic Booking" },
    label: {
      id: "Sistem booking dokter klinik dengan QRIS payment + reminder WhatsApp H-1.",
      en: "Doctor booking system with QRIS payment + 1-day-ahead WhatsApp reminder.",
    },
  },
  {
    id: "inventory",
    emoji: "📦",
    title: { id: "Inventory Minimarket", en: "Store Inventory" },
    label: {
      id: "Dashboard inventori minimarket — stok real-time, auto-alert reorder.",
      en: "Convenience-store inventory dashboard — real-time stock, auto reorder alerts.",
    },
  },
  {
    id: "support",
    emoji: "🎧",
    title: { id: "Helpdesk Lite", en: "Helpdesk Lite" },
    label: {
      id: "Helpdesk multi-channel — email + WA jadi tiket, SLA escalation otomatis.",
      en: "Multi-channel helpdesk — email + WA become tickets with automatic SLA escalation.",
    },
  },
];
