"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDash, selectActiveSession } from "@/lib/dash/store";
import { Bot, Sparkles } from "lucide-react";

interface AgentDrawerProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

// Capability tiers — underlying model/LLM is intentionally not surfaced.
const MODELS = [
  { id: "bailian/qwen3.5-plus", label: "Balanced" },
  { id: "bailian/glm-5", label: "Standard" },
  { id: "openai/gpt-4o", label: "Fast" },
  { id: "anthropic/claude-opus-4-7", label: "Deep" },
];

export function AgentDrawer({ open, onOpenChange }: AgentDrawerProps) {
  const session = useDash(selectActiveSession);
  const agent = useDash((s) => (session?.agentId ? s.agents[session.agentId] : null));
  const { upsertSession } = useDash(
    useShallow((s) => ({ upsertSession: s.upsertSession }))
  );

  const [systemPrompt, setSystemPrompt] = useState(session?.systemPrompt ?? "");
  const [model, setModel] = useState(session?.model ?? MODELS[0].id);
  const [title, setTitle] = useState(session?.title ?? "");

  useEffect(() => {
    if (open && session) {
      setSystemPrompt(session.systemPrompt ?? "");
      setModel(session.model ?? MODELS[0].id);
      setTitle(session.title);
    }
  }, [open, session]);

  if (!session) return null;

  function save() {
    if (!session) return;
    upsertSession({
      ...session,
      title: title.trim() || session.title,
      systemPrompt: systemPrompt.trim() || undefined,
      model,
      updatedAt: Date.now(),
    });
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="dash-deck dash-deck-overlay flex w-full flex-col gap-0 border-l border-border bg-card p-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4" /> Session settings
          </SheetTitle>
          <SheetDescription>
            Tune behavior for this conversation. Changes apply on the next message.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
          {agent ? (
            <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Bot className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{agent.name}</div>
                <div className="line-clamp-1 text-xs text-muted-foreground">
                  {agent.description || agent.specialty}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
              No agent attached. Pick one from the Agents button to get a tailored persona.
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="session-title" className="text-xs">
              Session title
            </Label>
            <Input
              id="session-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New chat"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="model" className="text-xs">
              Capability
            </Label>
            <select
              id="model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="bg-background border-input flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs outline-none focus:ring-2 focus:ring-ring"
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="system-prompt" className="text-xs">
              Instructions
            </Label>
            <Textarea
              id="system-prompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="You are a helpful assistant…"
              rows={8}
              className="resize-y"
            />
            <p className="text-[11px] text-muted-foreground">
              Prepended to every request in this session. Leave empty to use the agent default.
            </p>
          </div>
        </div>

        <SheetFooter className="border-t">
          <div className="flex w-full items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save}>Save</Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
