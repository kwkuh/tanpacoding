"use client";

import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { PageShell } from "./page-shell";
import { useDash } from "@/lib/dash/store";
import { buildRoster } from "@/lib/dash/roster";
import { channelsAllowed } from "@/lib/dash/plan";
import { useDashUser } from "../coin-avatar";
import { toast } from "../toast";
import {
  Send, MessageCircle, Loader2, Check, Unplug, Lock, Bot,
} from "lucide-react";

type Bound = {
  agentId: string;
  agentName: string;
  status: string;
  handle?: string | null;
} | null;

export function ChannelsView() {
  const setView = useDash((s) => s.setView);
  const agents = useDash((s) => s.agents);
  const laneRoles = useDash((s) => s.ui.laneRoles);
  const roster = useMemo(
    () => buildRoster(agents, laneRoles),
    [agents, laneRoles]
  );
  const { user } = useDashUser();
  const paid = channelsAllowed(user?.plan, user?.status);

  const [agentId, setAgentId] = useState<string>(roster[0]?.id ?? "");
  useEffect(() => {
    if (!agentId && roster[0]) setAgentId(roster[0].id);
  }, [roster, agentId]);
  const agentName =
    roster.find((r) => r.id === agentId)?.name || agentId;

  return (
    <PageShell
      title="Channels"
      subtitle="Connect WhatsApp & Telegram — one agent answers your messages"
    >
      {!paid && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-[#4a63d8]/30 bg-[#4a63d8]/5 p-4">
          <div className="flex items-center gap-2.5 text-[13px]">
            <Lock className="size-4 text-[#3a4fbf]" />
            <div>
              <div className="font-semibold text-[#3a4fbf]">
                Channels are a paid feature
              </div>
              <div className="text-[12px] text-muted-foreground">
                Upgrade to Pro or Team to connect WhatsApp & Telegram.
              </div>
            </div>
          </div>
          <button
            onClick={() => setView("billing")}
            className="dash-press rounded-md bg-[#191a1d] px-3 py-2 text-[13px] font-medium text-white"
          >
            View plans
          </button>
        </div>
      )}

      {/* Agent picker — required before connecting */}
      <div className="mb-5 rounded-[var(--radius)] border border-border p-4">
        <div className="dash-mono-label mb-2 flex items-center gap-1.5">
          <Bot className="size-3.5" /> Agent that answers
        </div>
        <div className="flex flex-wrap gap-1.5">
          {roster.map((r) => {
            const on = r.id === agentId;
            return (
              <button
                key={r.id}
                onClick={() => setAgentId(r.id)}
                className={
                  "dash-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition " +
                  (on
                    ? "border-[#4a63d8] bg-[#4a63d8]/10 text-[#4a63d8]"
                    : "border-border text-muted-foreground hover:bg-secondary")
                }
              >
                {on && <Check className="size-3" />}
                {r.name}
                <span className="opacity-60">· {r.role}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Every message from the connected channels is handled by this one
          agent.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TelegramCard
          paid={paid}
          agentId={agentId}
          agentName={agentName}
          onUpgrade={() => setView("billing")}
        />
        <WhatsAppCard
          paid={paid}
          agentId={agentId}
          agentName={agentName}
          onUpgrade={() => setView("billing")}
        />
      </div>
    </PageShell>
  );
}

function Card({
  icon,
  title,
  desc,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="dash-tile flex flex-col gap-3 rounded-[var(--radius)] border border-border p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-secondary">
          {icon}
        </span>
        <div>
          <div className="text-[15px] font-semibold">{title}</div>
          <div className="text-[12px] text-muted-foreground">{desc}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#4a63d8]";

function TelegramCard({
  paid,
  agentId,
  agentName,
  onUpgrade,
}: {
  paid: boolean;
  agentId: string;
  agentName: string;
  onUpgrade: () => void;
}) {
  const [tokenInput, setTokenInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conn, setConn] = useState<{ connected: boolean; handle?: string }>({
    connected: false,
  });

  useEffect(() => {
    fetch("/api/telegram", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setConn({ connected: !!j.connected, handle: j.botUsername });
      })
      .catch(() => {});
  }, []);

  async function connect() {
    if (busy) return;
    if (!paid) return onUpgrade();
    if (!agentId) return toast.error("Pick an agent first");
    if (!tokenInput.trim()) return toast.error("Paste your bot token");
    setBusy(true);
    const tid = toast.loading("Connecting Telegram…", {
      description: `Binding to ${agentName}`,
    });
    try {
      const r = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: tokenInput.trim(), agentId, agentName }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 402) {
        toast.update(tid, {
          variant: "error",
          title: "Paid plan required",
          description: j.error,
          action: { label: "View plans", onClick: onUpgrade },
          duration: 7000,
        });
        return;
      }
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setConn({ connected: true, handle: j.botUsername });
      setTokenInput("");
      toast.update(tid, {
        variant: "success",
        title: "Telegram connected",
        description: j.message || `@${j.botUsername} → ${agentName}`,
      });
    } catch (e) {
      toast.update(tid, {
        variant: "error",
        title: "Couldn't connect Telegram",
        description: (e as Error).message?.slice(0, 160) || "Try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (busy) return;
    setBusy(true);
    const tid = toast.loading("Disconnecting…");
    try {
      await fetch("/api/telegram", { method: "DELETE" });
      setConn({ connected: false });
      toast.update(tid, { variant: "success", title: "Telegram disconnected" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      icon={<Send className="size-5 text-[#229ED9]" />}
      title="Telegram"
      desc="Connect a bot — paste its token from @BotFather"
    >
      {conn.connected ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-secondary/50 px-3 py-2.5">
          <span className="inline-flex items-center gap-2 text-[13px]">
            <Check className="size-4 text-[oklch(0.55_0.15_150)]" />
            Connected{conn.handle ? ` · @${conn.handle}` : ""}
          </span>
          <button
            onClick={disconnect}
            disabled={busy}
            className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[12px] hover:bg-secondary disabled:opacity-50"
          >
            <Unplug className="size-3.5" /> Disconnect
          </button>
        </div>
      ) : (
        <>
          <input
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="123456:ABC-DEF… (BotFather token)"
            className={inputCls}
            type="password"
          />
          <button
            onClick={connect}
            disabled={busy || !paid}
            title={!paid ? "Paid plan required" : undefined}
            className="dash-press inline-flex items-center justify-center gap-1.5 rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : !paid ? (
              <Lock className="size-3.5" />
            ) : (
              <Send className="size-3.5" />
            )}
            Connect to {agentName || "agent"}
          </button>
        </>
      )}
    </Card>
  );
}

function WhatsAppCard({
  paid,
  agentId,
  agentName,
  onUpgrade,
}: {
  paid: boolean;
  agentId: string;
  agentName: string;
  onUpgrade: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<{
    connected: boolean;
    status?: string;
    pairing?: string;
  }>({ connected: false });

  useEffect(() => {
    fetch("/api/whatsapp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j)
          setState({
            connected: !!j.connected,
            status: j.bound?.status,
          });
      })
      .catch(() => {});
  }, []);

  async function connect() {
    if (busy) return;
    if (!paid) return onUpgrade();
    if (!agentId) return toast.error("Pick an agent first");
    setBusy(true);
    const tid = toast.loading("Starting WhatsApp…", {
      description: `Binding to ${agentName}`,
    });
    try {
      const r = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, agentName }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 402) {
        toast.update(tid, {
          variant: "error",
          title: "Paid plan required",
          description: j.error,
          action: { label: "View plans", onClick: onUpgrade },
          duration: 7000,
        });
        return;
      }
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setState({
        connected: false,
        status: "connecting",
        pairing: j.pairing,
      });
      toast.update(tid, {
        variant: "success",
        title: "WhatsApp starting",
        description:
          j.message || "Scan the pairing QR from your agent to link.",
        duration: 6000,
      });
    } catch (e) {
      toast.update(tid, {
        variant: "error",
        title: "Couldn't start WhatsApp",
        description: (e as Error).message?.slice(0, 160) || "Try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (busy) return;
    setBusy(true);
    const tid = toast.loading("Disconnecting…");
    try {
      await fetch("/api/whatsapp", { method: "DELETE" });
      setState({ connected: false });
      toast.update(tid, { variant: "success", title: "WhatsApp disconnected" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      icon={<MessageCircle className="size-5 text-[#25D366]" />}
      title="WhatsApp"
      desc="Link your number via Baileys — scan a pairing QR"
    >
      {state.connected ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-secondary/50 px-3 py-2.5">
          <span className="inline-flex items-center gap-2 text-[13px]">
            <Check className="size-4 text-[oklch(0.55_0.15_150)]" />
            Connected
          </span>
          <button
            onClick={disconnect}
            disabled={busy}
            className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[12px] hover:bg-secondary disabled:opacity-50"
          >
            <Unplug className="size-3.5" /> Disconnect
          </button>
        </div>
      ) : (
        <>
          <button
            onClick={connect}
            disabled={busy || !paid}
            title={!paid ? "Paid plan required" : undefined}
            className="dash-press inline-flex items-center justify-center gap-1.5 rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : !paid ? (
              <Lock className="size-3.5" />
            ) : (
              <MessageCircle className="size-3.5" />
            )}
            Connect to {agentName || "agent"}
          </button>
          {state.status === "connecting" && (
            <div className="rounded-md border border-border bg-secondary/40 p-3">
              <div className="dash-mono-label mb-1">Pairing</div>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
{state.pairing ||
  "WhatsApp is starting on your runtime. Open your agent to scan the pairing QR and link your number."}
              </pre>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
