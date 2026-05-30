"use client";

import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp, Square, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDash } from "@/lib/dash/store";
import { sendMessage } from "@/lib/dash/send";

export function Composer({ sessionId }: { sessionId: string }) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const streaming = useDash((s) => s.chat.streaming);
  const abortStreaming = useDash((s) => s.abortStreaming);

  // autosize
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  const isStreaming = streaming === "streaming" || streaming === "connecting";

  function send() {
    const text = value.trim();
    if (!text || isStreaming) return;
    setValue("");
    void sendMessage(sessionId, text);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="bg-transparent px-4 pb-5 pt-3">
      <div className="mx-auto max-w-3xl">
        <div className={cn("dash-composer flex items-end gap-2 rounded-2xl p-2")}>
          <Button variant="ghost" size="icon" className="size-8 shrink-0" disabled title="Attach (coming soon)">
            <Paperclip className="size-4 text-muted-foreground" />
          </Button>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Send a message…  (Shift+Enter for newline)"
            className="min-h-[36px] flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {isStreaming ? (
            <Button
              size="icon"
              variant="default"
              className="dash-press dash-avatar-user size-9 shrink-0 rounded-full"
              onClick={abortStreaming}
              title="Stop"
            >
              <Square className="size-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              size="icon"
              className={cn(
                "dash-press size-9 shrink-0 rounded-full transition-all",
                value.trim() ? "dash-avatar-user" : "bg-muted text-muted-foreground hover:bg-accent"
              )}
              onClick={send}
              disabled={!value.trim()}
              title="Send"
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
        <div className="mt-1.5 px-2 text-[11px] text-muted-foreground">
          TanpaCoding may produce inaccurate information. Verify before relying on it.
        </div>
      </div>
    </div>
  );
}
