"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  useDash,
  selectActiveSession,
  selectActiveWsRuns,
} from "@/lib/dash/store";
import { runWorkspace } from "@/lib/dash/workspace";
import { parseArtifacts, stripArtifacts, downloadArtifact } from "@/lib/dash/artifacts";
import { newSession } from "@/lib/dash/utils";
import { LANES, LANE_META, type Lane, type Artifact, type Modality } from "@/lib/dash/types";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  ArrowUp, Square, Code2, Eye, Copy, Check, Download, Boxes,
} from "lucide-react";
import { LiveWork, ScanBar, Caret } from "../live";
import { CreditsBadge } from "../credits-badge";
import { ReactiveEmoji } from "../greeting-banner";

export function WorkspaceView() {
  const session = useDash(selectActiveSession);
  const runs = useDash(useShallow(selectActiveWsRuns));
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { upsertSession, setActiveSession } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
    }))
  );
  const [agent, setAgent] = useState<Lane>("taco");
  const [modality, setModality] = useState<Modality>("text");

  const latest = runs[runs.length - 1];
  const streamingNow = latest?.status === "streaming";
  const artifacts = useMemo(
    () => (latest ? parseArtifacts(latest.content, streamingNow) : []),
    [latest, latest?.content, streamingNow]
  );
  // The preview pane only appears when there's real output or active work —
  // never an empty placeholder in the way.
  const showPanel = artifacts.length > 0 || streamingNow;

  function ensureSession(): string {
    if (session) return session.id;
    const s = newSession({ companyId: activeCompanyId, title: "Workspace" });
    upsertSession(s);
    setActiveSession(s.id);
    return s.id;
  }

  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Boxes className="size-4" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">Workspace</div>
            <div className="text-[12px] text-muted-foreground">
              Build anything — live preview as it&rsquo;s made
            </div>
          </div>
        </div>
        {latest?.status === "streaming" && <LiveWork label="building" className="mr-1" />}
        <CreditsBadge />
        <div className="flex items-center gap-1">
          {LANES.map((l) => (
            <button
              key={l}
              onClick={() => setAgent(l)}
              data-on={agent === l ? "1" : "0"}
              className="dash-cap dash-press"
            >
              {LANE_META[l].label}
            </button>
          ))}
        </div>
      </header>

      {/* modality bar — super dashboard: text · code · image · video · audio */}
      <div className="dash-deck-chrome flex items-center gap-2 border-b px-4 py-2">
        <span className="dash-mono-label mr-1">Make</span>
        {(
          [
            ["text", "Text"],
            ["code", "Code / App"],
            ["image", "Image"],
            ["video", "Video"],
            ["audio", "Audio"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setModality(m)}
            data-on={modality === m ? "1" : "0"}
            className="dash-cap dash-press"
          >
            {label}
          </button>
        ))}
        {(modality === "image" || modality === "video" || modality === "audio") && (
          <span className="ml-2 rounded-full border border-[#4a63d8]/30 bg-[#4a63d8]/8 px-2 py-0.5 text-[11px] text-[#4a63d8]">
            generation API connecting soon — renders the moment it&rsquo;s live
          </span>
        )}
      </div>
      {latest?.status === "streaming" && <ScanBar />}

      <div className="flex min-h-0 flex-1">
        {/* Left — conversation. Goes full-width until there's something to show. */}
        <div
          className={cn(
            "flex flex-col",
            showPanel
              ? "w-[42%] min-w-[340px] border-r border-border"
              : "mx-auto w-full max-w-3xl"
          )}
        >
          <div className="flex-1 overflow-y-auto px-5 py-6">
            {runs.length === 0 ? (
              <div className="flex flex-col items-center gap-4 py-20 text-center">
                <ReactiveEmoji size={52} label="sparkles">✨</ReactiveEmoji>
                <h1 className="dash-deck-title text-2xl">
                  Ask for anything.
                </h1>
                <p className="max-w-sm text-[14px] leading-relaxed text-muted-foreground">
                  Answers, plans, writing, research, advice, decisions — or
                  things to build. The agent replies normally, and whatever it
                  builds renders here live as it&rsquo;s written.
                </p>
                <div className="mt-2 flex flex-col gap-1.5 text-[13px] text-muted-foreground">
                  <span>&ldquo;Plan a 3-day trip to Bali under $500&rdquo;</span>
                  <span>&ldquo;Write a cover letter for a barista job&rdquo;</span>
                  <span>&ldquo;Make a one-page site for my bakery&rdquo;</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {runs.map((r) => (
                  <div key={r.id} className="flex flex-col gap-2">
                    <div className="dash-turn px-3 py-2 text-[13px] font-medium">
                      {r.prompt}
                    </div>
                    <div className="dash-lane-msg">
                      {r.content ? (
                        <>
                          <MarkdownRenderer content={stripArtifacts(r.content)} />
                          {r.status === "streaming" && <Caret />}
                        </>
                      ) : (
                        <LiveWork label="thinking" />
                      )}
                    </div>
                    {r.error && (
                      <div className="text-[13px] text-destructive">{r.error}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <Composer
            onSend={(t) => runWorkspace(ensureSession(), t, agent, modality)}
          />
        </div>

        {/* Right — artifact studio: only when there's actually work/output */}
        {showPanel && (
          <ArtifactPanel
            artifacts={artifacts}
            streaming={latest?.status === "streaming"}
          />
        )}
      </div>
    </div>
  );
}

function ArtifactPanel({
  artifacts,
  streaming,
}: {
  artifacts: Artifact[];
  streaming?: boolean;
}) {
  const [sel, setSel] = useState(0);
  const [mode, setMode] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (sel >= artifacts.length) setSel(Math.max(0, artifacts.length - 1));
  }, [artifacts.length, sel]);

  // While building, follow the freshest piece so the live preview is in view.
  useEffect(() => {
    if (streaming && artifacts.length > 0) setSel(artifacts.length - 1);
  }, [streaming, artifacts.length]);

  const a = artifacts[sel];

  if (!a) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Code2 className="size-7 text-muted-foreground" />
        {streaming ? (
          <LiveWork label="building — live preview" />
        ) : (
          <p className="dash-mono-label">Live preview appears here</p>
        )}
      </div>
    );
  }

  const showPreview = mode === "preview" && a.previewable;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-3 py-2">
        {artifacts.map((art, i) => (
          <button
            key={art.id}
            onClick={() => setSel(i)}
            className={cn(
              "dash-press shrink-0 rounded-md px-2.5 py-1 text-[12px]",
              i === sel
                ? "bg-secondary font-medium text-foreground"
                : "text-muted-foreground hover:bg-secondary"
            )}
          >
            {art.title}
          </button>
        ))}
      </div>

      {/* toolbar */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="dash-lane-chip">{a.kind}</span>
        <span className="dash-mono-label">{a.title}</span>
        <div className="ml-auto flex items-center gap-1">
          {a.kind === "html" && (
            <div className="mr-1 flex rounded-md border border-border p-0.5">
              <button
                onClick={() => setMode("preview")}
                className={cn(
                  "dash-press rounded px-2 py-0.5 text-[12px]",
                  mode === "preview" && "bg-secondary font-medium"
                )}
              >
                <Eye className="mr-1 inline size-3" /> Preview
              </button>
              <button
                onClick={() => setMode("code")}
                className={cn(
                  "dash-press rounded px-2 py-0.5 text-[12px]",
                  mode === "code" && "bg-secondary font-medium"
                )}
              >
                <Code2 className="mr-1 inline size-3" /> Code
              </button>
            </div>
          )}
          <button
            onClick={() => {
              navigator.clipboard.writeText(a.url || a.code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
            className="dash-press rounded-md border border-border px-2 py-1 text-[12px] hover:bg-secondary"
          >
            {copied ? <Check className="inline size-3" /> : <Copy className="inline size-3" />}
          </button>
          <button
            onClick={() => downloadArtifact(a)}
            className="dash-press rounded-md border border-border px-2 py-1 text-[12px] hover:bg-secondary"
          >
            <Download className="mr-1 inline size-3" /> Download
          </button>
        </div>
      </div>

      {/* body — renders by kind (future-ready for image/video/audio gen) */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[oklch(0.985_0.002_270)]">
        {a.kind === "image" && a.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.url} alt={a.title} className="max-h-full max-w-full object-contain" />
        ) : a.kind === "video" && a.url ? (
          <video src={a.url} controls className="max-h-full max-w-full" />
        ) : a.kind === "audio" && a.url ? (
          <audio src={a.url} controls className="w-[80%]" />
        ) : showPreview ? (
          <iframe
            title={a.title}
            className="h-full w-full border-0 bg-white"
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={a.code}
          />
        ) : (
          <pre className="m-0 h-full w-full overflow-auto p-4 text-left text-[12.5px] leading-relaxed">
            <code>{a.code}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

function Composer({ onSend }: { onSend: (t: string) => void }) {
  const [v, setV] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const streaming = useDash((s) => s.chat.streaming);
  const abort = useDash((s) => s.abortStreaming);
  const busy = streaming === "streaming" || streaming === "connecting";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 150) + "px";
  }, [v]);

  function go() {
    const t = v.trim();
    if (!t || busy) return;
    setV("");
    onSend(t);
  }

  return (
    <div className="dash-deck-chrome border-t px-4 py-3">
      <div className="dash-deck-composer flex items-end gap-2 p-2">
        <textarea
          ref={ref}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              go();
            }
          }}
          rows={1}
          placeholder="Describe what to build — page, app, script, doc…"
          className="min-h-[34px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        {busy ? (
          <button
            onClick={abort}
            className="dash-press dash-deck-mono flex size-9 items-center justify-center"
            title="Stop"
          >
            <Square className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            onClick={go}
            disabled={!v.trim()}
            className={cn(
              "dash-press flex size-9 items-center justify-center rounded-md transition",
              v.trim() ? "dash-deck-mono" : "bg-secondary text-muted-foreground"
            )}
            title="Build"
          >
            <ArrowUp className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
