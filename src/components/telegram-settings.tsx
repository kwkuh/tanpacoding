"use client";
import { useState, useEffect } from "react";
import { Send, CheckCircle, XCircle, Loader2, ExternalLink } from "lucide-react";

interface TelegramSettingsProps {
  sessionToken: string;
}

export function TelegramSettings({ sessionToken }: TelegramSettingsProps) {
  const [status, setStatus] = useState<"loading"|"connected"|"disconnected">("loading");
  const [botUsername, setBotUsername] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/telegram", { headers: { "x-session-token": sessionToken } })
      .then(r => r.json())
      .then(d => {
        setStatus(d.connected ? "connected" : "disconnected");
        if (d.botUsername) setBotUsername(d.botUsername);
      })
      .catch(() => setStatus("disconnected"));
  }, [sessionToken]);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(""); setSuccess("");
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": sessionToken },
        body: JSON.stringify({ botToken: token }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error); return; }
      setStatus("connected");
      setBotUsername(d.botUsername);
      setSuccess(d.message);
      setToken("");
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const disconnect = async () => {
    setSaving(true);
    await fetch("/api/telegram", { method: "DELETE", headers: { "x-session-token": sessionToken } });
    setStatus("disconnected"); setBotUsername(""); setSaving(false);
    setSuccess("");
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0f0f0f] p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-[#229ED9]/20 flex items-center justify-center text-[#229ED9] text-sm font-bold">✈</div>
        <div>
          <h3 className="font-bold text-white text-sm">Telegram</h3>
          <p className="text-white/40 text-xs">Connect your Telegram bot</p>
        </div>
        {status === "connected" && (
          <span className="ml-auto flex items-center gap-1 text-xs text-green-400 font-medium">
            <CheckCircle className="h-3.5 w-3.5" /> Connected
          </span>
        )}
      </div>

      {status === "loading" && (
        <div className="flex items-center gap-2 text-white/40 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking status...
        </div>
      )}

      {status === "connected" && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 bg-[#229ED9]/5 border border-[#229ED9]/20 rounded-lg px-4 py-3">
            <span className="text-[#229ED9] font-mono font-bold">@{botUsername}</span>
            <a href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer"
              className="ml-auto text-white/40 hover:text-white transition-colors">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="text-white/40 text-xs">Your agent is live on Telegram. Start chatting at <span className="text-[#229ED9]">t.me/{botUsername}</span></p>
          <button onClick={disconnect} disabled={saving}
            className="text-xs text-red-400/60 hover:text-red-400 transition-colors">
            {saving ? "Disconnecting..." : "Disconnect"}
          </button>
        </div>
      )}

      {status === "disconnected" && (
        <form onSubmit={connect} className="space-y-3">
          <div>
            <input
              value={token} onChange={e => setToken(e.target.value)}
              placeholder="Bot token from @BotFather"
              className="w-full bg-[#000] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-[#229ED9]/50 transition-colors placeholder:text-white/20"
            />
            <p className="text-white/30 text-xs mt-1.5">
              <span className="text-[#229ED9]">@BotFather</span> → /newbot → copy token
            </p>
          </div>
          {error && <p className="text-red-400 text-xs">{error}</p>}
          {success && <p className="text-green-400 text-xs">{success}</p>}
          <button type="submit" disabled={saving || !token.trim()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-40 transition-all"
            style={{background:"linear-gradient(135deg, #229ED9, #1a7fb8)"}}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {saving ? "Connecting..." : "Connect Telegram"}
          </button>
        </form>
      )}
    </div>
  );
}
